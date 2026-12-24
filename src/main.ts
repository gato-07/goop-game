import './style.css';
import { Game } from './game/game';
import { AuthModalController } from './ui/authModal';
import { CoopLobbyModalController } from './ui/coopLobbyModal';
import { TouchControlsController } from './ui/touchControls';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Canvas element #game-canvas not found');
}

const authModal = new AuthModalController();
const touchControls = new TouchControlsController();
const coopModal = new CoopLobbyModalController();
const game = new Game(canvas, authModal, touchControls, coopModal);
game.start();
