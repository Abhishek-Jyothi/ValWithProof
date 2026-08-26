import React from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider, Navigate } from 'react-router-dom';

import App from './App.jsx';
import Match from './views/Match.jsx';
import Mentor from './views/Mentor.jsx';
import Meetings from './views/Meetings.jsx';
import Messages from './views/Messages.jsx';
import Credits from './views/Credits.jsx';
import Pitch from './views/Pitch.jsx';
import './styles/app.css';

const router = createHashRouter([{
  path: '/',
  element: <App/>,
  children: [
    { index: true, element: <Navigate to="/match" replace/> },
    { path: 'match', element: <Match/> },
    { path: 'mentor/:id', element: <Mentor/> },
    { path: 'meetings', element: <Meetings/> },
    { path: 'messages', element: <Messages/> },
    { path: 'messages/:mentorId', element: <Messages/> },
    { path: 'credits', element: <Credits/> },
    { path: 'pitch', element: <Pitch/> },
    { path: '*', element: <Navigate to="/match" replace/> }
  ]
}]);

createRoot(document.getElementById('root')).render(
  <React.StrictMode><RouterProvider router={router}/></React.StrictMode>
);
