import React from 'react';
import ReactDOM from 'react-dom/client';
import GalleryPage from './components/GalleryPage.jsx';
import FallingPetals from './components/FallingPetals.jsx';
import SoundControls from './components/SoundControls.jsx';
import './styles/global.css';
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><FallingPetals/><SoundControls/><GalleryPage/></React.StrictMode>);
