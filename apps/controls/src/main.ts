import { startControls } from '../../../src/game/common/controls/startControls';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';

void startControls().catch((error: unknown) => reportStartupError('[Framework]', 'Initialization failed', error));
