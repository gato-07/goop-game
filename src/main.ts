import './style.css';
import { Game } from './game/game';
import { AuthModalController } from './ui/authModal';
import { TouchControlsController } from './ui/touchControls';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #game-canvas not found');
}

const authModal = new AuthModalController();
const touchControls = new TouchControlsController();
const game = new Game(canvas, authModal, touchControls);
game.start();
