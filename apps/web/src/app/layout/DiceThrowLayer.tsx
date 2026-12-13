import { DiceOverlay } from '../../components/dice/DiceOverlay';
import { useDiceThrowRequest } from '../diceAnimationHooks';

export function DiceThrowLayer() {
  const { request, finish } = useDiceThrowRequest();
  return <DiceOverlay request={request} onFinish={finish} />;
}
