import BrandMark from './BrandMark';
import Icon from './Icon';

export default function TitleBar({ minimizeToTray = true }) {
  return (
    <div className="title-bar">
      <div className="title-bar-drag-region">
        <span className="title-bar-mark">
          <BrandMark size={19} />
        </span>
        <span className="title-bar-text">
          MONOFORM <span>/</span> JELLYFIN AUDIO
        </span>
      </div>
      <div className="window-controls">
        <button
          className="minimize-btn"
          onClick={() => window.api.window.minimize()}
          title={minimizeToTray ? 'Minimize to tray' : 'Minimize'}
          aria-label={minimizeToTray ? 'Minimize to tray' : 'Minimize window'}
        >
          <Icon name="minus" size={13} />
        </button>
        <button
          className="maximize-btn"
          onClick={() => window.api.window.maximize()}
          title="Maximize or restore"
          aria-label="Maximize or restore window"
        >
          <Icon name="square" size={12} strokeWidth={1.8} />
        </button>
        <button
          className="close-btn"
          onClick={() => window.api.window.close()}
          title="Close"
          aria-label="Close window"
        >
          <Icon name="close" size={13} />
        </button>
      </div>
    </div>
  );
}
