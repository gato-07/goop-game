import './style.css';
import { Game } from './game/game';
import { AuthModalController } from './ui/authModal';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #game-canvas not found');
}

const authModal = new AuthModalController();
const game = new Game(canvas, authModal);
game.start();
