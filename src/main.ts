import './styles/main.css';
import { carriesTable, loadState } from './state';
import { mountApp } from './ui/app';
import { find } from './ui/dom';

const root = find<HTMLElement>('#calculator');
const start = () => mountApp(root, loadState(location.hash, navigator.language));

start();
// someone pasted another shared table into this tab
addEventListener('hashchange', () => {
  if (carriesTable(location.hash)) start();
});
