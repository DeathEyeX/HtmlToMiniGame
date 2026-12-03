import { startModelViewer } from '../../../src/game/common/model-viewer/startModelViewer';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';

void startModelViewer().catch((error: unknown) => reportStartupError('[ThreeDraco]', 'Fatal error', error));
