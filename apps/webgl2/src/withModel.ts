import { startModelViewer } from '../../../src/game/common/model-viewer/startModelViewer';
import { reportStartupError } from '../../../src/game/common/ui/reportStartupError';

void startModelViewer().catch((error: unknown) => reportStartupError('[WebGL2]', 'WebGL2 诊断失败', error));
