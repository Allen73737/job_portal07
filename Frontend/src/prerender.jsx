import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import GlobalLayout from './GlobalLayout';
import LandingPage from './components/SignIn/LandingPage';

export const render = () => renderToString(<StaticRouter location="/"><GlobalLayout><LandingPage /></GlobalLayout></StaticRouter>);
