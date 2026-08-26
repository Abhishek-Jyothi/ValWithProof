"""
Stage 2 of training: labeled corpus -> a JSON model the Node engine can load.

    python3 ml/train.py

Writes:
    src/normalize/model/industry-model.json   the artifact the engine loads
    ml/data/metrics.json                      held-out scores, per class

TF-IDF + multinomial logistic regression. Deliberately not a transformer: the
engine's contract is "no network, no LLM, deterministic, zero dependencies", and a
linear model exports to a few hundred KB of JSON that plain JavaScript can score
exactly. A fine-tuned BERT would need a Python process in production and would
break that contract for a few points of macro-F1.

Two training passes. Pass 1 fits a wide vocabulary and ranks features by how much
weight the classifier actually put on them. Pass 2 refits on only the surviving
features, so the exported vocabulary IS the model's vocabulary — the L2 norm the
JS computes then matches scikit-learn exactly, rather than approximately.
"""

import json
import os
import re
import sys

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer, ENGLISH_STOP_WORDS
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, accuracy_score, f1_score
from sklearn.model_selection import train_test_split

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CORPUS = os.path.join(HERE, 'data', 'corpus.csv')
MODEL_DIR = os.path.join(ROOT, 'src', 'normalize', 'model')
MODEL_PATH = os.path.join(MODEL_DIR, 'industry-model.json')
METRICS_PATH = os.path.join(HERE, 'data', 'metrics.json')
LEXICON_PATH = os.path.join(ROOT, 'src', 'normalize', 'lexicon.json')

SEED = 20260803          # fixed: same corpus must always give the same model
KEEP_FEATURES = 9000     # exported vocabulary size, trades JSON weight for recall
DECIMALS = 4             # coefficient rounding; JSON size vs numerical fidelity

# scikit-learn's default token pattern. The JS tokenizer must match it character
# for character, so it is written down here and copied into the exported model.
TOKEN_PATTERN = r'(?u)\b\w\w+\b'


# --------------------------------------------------------------- baseline

def lexicon_baseline(texts, classes):
    """
    Reimplements what `Normalizer.js` does today: scan the text for the longest
    matching term per industry and take the highest score.

    Without this number the model's accuracy means nothing — the question is not
    "is it good?" but "is it better than the keywords already in the repo?".
    """
    lexicon = json.load(open(LEXICON_PATH, encoding='utf-8'))['industries']
    known = set(classes)

    # One alternation per industry rather than one regex per term: same longest-match
    # semantics, ~10x fewer scans over the test set.
    compiled = {}
    for industry, terms in lexicon.items():
        if industry not in known:
            continue
        alts = '|'.join(re.escape(t) for t in sorted(terms, key=len, reverse=True))
        compiled[industry] = re.compile(r'(?:^|\W)(' + alts + r')(?:s|es)?(?:\W|$)')

    out = []
    for text in texts:
        hay = text.lower()
        best, best_score = None, 0.0
        for industry, rx in compiled.items():
            found = rx.findall(hay)
            if not found:
                continue
            score = max(len(m) for m in found) / 40
            if score > best_score:
                best, best_score = industry, score
        out.append(best if best else '__none__')
    return out


# ---------------------------------------------------------------- export

def export_model(vectorizer, clf, metrics):
    vocab = vectorizer.vocabulary_
    terms = [None] * len(vocab)
    for term, idx in vocab.items():
        terms[idx] = term

    coef = np.round(clf.coef_, DECIMALS)
    idf = np.round(vectorizer.idf_, DECIMALS)

    model = {
        'schema': 'valwithproof/industry-classifier@1',
        'createdFrom': 'ml/train.py',
        'algorithm': 'tfidf(1-2gram) + multinomial logistic regression',
        'tokenPattern': TOKEN_PATTERN,
        'lowercase': True,
        'sublinearTf': True,
        'norm': 'l2',
        'ngramMax': 2,
        'stripAccents': 'unicode',
        # Shipped rather than reimplemented: scikit-learn removes these BEFORE
        # forming bigrams, so JS must use the identical list or the n-grams differ.
        'stopWords': sorted(ENGLISH_STOP_WORDS),
        'classes': list(clf.classes_),
        'terms': terms,
        'idf': [float(v) for v in idf],
        'coef': [[float(v) for v in row] for row in coef],
        'intercept': [float(round(v, DECIMALS)) for v in clf.intercept_],
        'metrics': metrics,
        # Below this confidence the engine keeps the lexicon's answer. Derived from
        # the held-out confidence sweep, not chosen by hand.
        'threshold': metrics['recommendedThreshold'],
        # Industries the engine knows but the training taxonomies never labelled.
        # The model must never be trusted to rule on these; the lexicon owns them.
        'uncoveredIndustries': metrics['uncoveredIndustries'],
    }

    os.makedirs(MODEL_DIR, exist_ok=True)
    with open(MODEL_PATH, 'w', encoding='utf-8') as fh:
        json.dump(model, fh, separators=(',', ':'))
    return model


# ------------------------------------------------------------------ main

def main():
    if not os.path.exists(CORPUS):
        sys.exit('No corpus. Run: python3 ml/build_corpus.py --data <folder>')

    df = pd.read_csv(CORPUS)
    df = df.dropna(subset=['text', 'industry'])
    print(f'Corpus: {len(df)} rows, {df["industry"].nunique()} classes\n')

    X_train, X_test, y_train, y_test = train_test_split(
        df['text'].values, df['industry'].values,
        test_size=0.2, random_state=SEED, stratify=df['industry'].values
    )
    print(f'Train {len(X_train)}  ·  Test {len(X_test)}\n')

    common = dict(
        lowercase=True, sublinear_tf=True, norm='l2',
        ngram_range=(1, 2), token_pattern=TOKEN_PATTERN,
        strip_accents='unicode', stop_words='english',
    )

    # ---- pass 1: wide vocabulary, used only to rank features
    # Cached to disk because feature selection is the expensive half and it only
    # needs redoing when the corpus changes. Delete features.json to force it.
    feature_cache = os.path.join(HERE, 'data', 'features.json')
    if os.path.exists(feature_cache):
        keep_terms = json.load(open(feature_cache, encoding='utf-8'))
        print(f'Pass 1: reusing cached feature set ({len(keep_terms)} terms)\n')
    else:
        print('Pass 1: ranking features…')
        wide = TfidfVectorizer(min_df=5, max_features=25000, **common)
        Xw = wide.fit_transform(X_train)
        probe = LogisticRegression(
            max_iter=150, C=2.0, class_weight='balanced',
            solver='lbfgs', random_state=SEED,
        )
        probe.fit(Xw, y_train)

        importance = np.abs(probe.coef_).max(axis=0)
        keep_idx = np.argsort(importance)[::-1][:KEEP_FEATURES]
        inv = {i: t for t, i in wide.vocabulary_.items()}
        keep_terms = sorted(inv[i] for i in keep_idx)
        with open(feature_cache, 'w', encoding='utf-8') as fh:
            json.dump(keep_terms, fh)
        print(f'  {Xw.shape[1]} features -> keeping {len(keep_terms)} (cached)\n')

    # ---- pass 2: refit on exactly the vocabulary we will ship
    print('Pass 2: training final model…')
    vec = TfidfVectorizer(vocabulary=keep_terms, **common)
    Xtr = vec.fit_transform(X_train)
    Xte = vec.transform(X_test)

    clf = LogisticRegression(
        max_iter=250, C=6.0, class_weight='balanced',
        solver='lbfgs', random_state=SEED,
    )
    clf.fit(Xtr, y_train)

    pred = clf.predict(Xte)
    acc = accuracy_score(y_test, pred)
    macro = f1_score(y_test, pred, average='macro')

    base = lexicon_baseline(X_test, list(clf.classes_))
    base_acc = accuracy_score(y_test, base)
    base_macro = f1_score(y_test, base, average='macro', labels=list(clf.classes_))
    abstained = sum(1 for b in base if b == '__none__') / len(base)

    print('\n' + '=' * 66)
    print(f'{"":22s}{"accuracy":>12s}{"macro-F1":>12s}')
    print(f'{"lexicon (current)":22s}{base_acc:>12.3f}{base_macro:>12.3f}   '
          f'no match on {abstained:.0%} of texts')
    print(f'{"trained model":22s}{acc:>12.3f}{macro:>12.3f}')
    print('=' * 66 + '\n')

    print(classification_report(y_test, pred, digits=3, zero_division=0))

    # ---- how far can the model be trusted?
    # The engine should only override the lexicon when the model is actually sure.
    # This sweep picks that threshold from data instead of guessing at it.
    proba = clf.predict_proba(Xte)
    top = proba.max(axis=1)
    correct = (pred == y_test)
    print('confidence  covers   accuracy on covered')
    sweep = {}
    for thr in (0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90):
        mask = top >= thr
        cov = float(mask.mean())
        acc_at = float(correct[mask].mean()) if mask.any() else 0.0
        sweep[f'{thr:.2f}'] = {'coverage': round(cov, 4), 'accuracy': round(acc_at, 4)}
        print(f'   >= {thr:.2f}   {cov:6.1%}   {acc_at:6.1%}')

    # Lowest threshold that clears 80% precision on what it chooses to answer.
    recommended = 0.90
    for thr in (0.30, 0.40, 0.50, 0.60, 0.70, 0.80, 0.90):
        if sweep[f'{thr:.2f}']['accuracy'] >= 0.80:
            recommended = thr
            break
    print(f'\nRecommended override threshold: {recommended:.2f} '
          f'({sweep[f"{recommended:.2f}"]["coverage"]:.0%} of inputs, '
          f'{sweep[f"{recommended:.2f}"]["accuracy"]:.0%} accurate)\n')

    engine_industries = list(json.load(open(LEXICON_PATH, encoding='utf-8'))['industries'].keys())
    uncovered = [i for i in engine_industries if i not in set(clf.classes_)]
    print(f'Engine industries with no training data: {uncovered}')

    report = classification_report(y_test, pred, digits=4, zero_division=0, output_dict=True)
    metrics = {
        'seed': SEED,
        'trainRows': int(len(X_train)),
        'testRows': int(len(X_test)),
        'features': int(Xtr.shape[1]),
        'accuracy': round(float(acc), 4),
        'macroF1': round(float(macro), 4),
        'baseline': {
            'name': 'lexicon keyword match (Normalizer.js today)',
            'accuracy': round(float(base_acc), 4),
            'macroF1': round(float(base_macro), 4),
            'abstainRate': round(float(abstained), 4),
        },
        'perClass': {
            k: {m: round(float(x), 4) for m, x in v.items()}
            for k, v in report.items() if isinstance(v, dict)
        },
        'confidenceSweep': sweep,
        'recommendedThreshold': recommended,
        'uncoveredIndustries': uncovered,
    }

    model = export_model(vec, clf, metrics)
    with open(METRICS_PATH, 'w', encoding='utf-8') as fh:
        json.dump(metrics, fh, indent=2)

    size_kb = os.path.getsize(MODEL_PATH) / 1024
    print(f'\nWrote {MODEL_PATH}  ({size_kb:.0f} KB, {len(model["terms"])} terms, '
          f'{len(model["classes"])} classes)')

    # A handful of held-out predictions to sanity-check by eye, plus the exact
    # vectors the JS parity test will replay.
    probe_texts = [
        'A platform where pet owners can book veterinarians online with video consultations.',
        'An app that lets students find tutors and take practice tests.',
        'Software for small teams to track expenses and approve reimbursements.',
        'A subscription service delivering home cooked meals daily to offices.',
        'A tool that helps lawyers review contracts and flag risky clauses.',
    ]
    probs = clf.predict_proba(vec.transform(probe_texts))
    parity = []
    print('\nSample predictions:')
    for text, row in zip(probe_texts, probs):
        order = np.argsort(row)[::-1][:3]
        top = [(clf.classes_[i], round(float(row[i]), 4)) for i in order]
        print(f'  {top[0][0]:15s} {top[0][1]:.3f}   {text[:58]}…')
        parity.append({'text': text, 'top3': top})

    with open(os.path.join(HERE, 'data', 'parity-cases.json'), 'w', encoding='utf-8') as fh:
        json.dump(parity, fh, indent=2)


if __name__ == '__main__':
    main()
