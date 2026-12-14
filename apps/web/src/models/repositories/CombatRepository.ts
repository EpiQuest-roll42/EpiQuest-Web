import type {
  ActionResolutionGm,
  CombatGm,
  NextTurnResult,
  ParameterActionId,
  ParameterCombatId,
  ParameterMapId,
  ProposeActionInput,
  ProposedAction,
  StartCombatInput,
  UpdatePendingActionInput,
} from '../api/schema';

export interface CombatRepository {
  startCombat(mapId: ParameterMapId, input: StartCombatInput): Promise<CombatGm>;
  endCombat(combatId: ParameterCombatId): Promise<CombatGm>;
  getCombat(combatId: ParameterCombatId): Promise<CombatGm>;
  nextTurn(combatId: ParameterCombatId): Promise<NextTurnResult>;
  proposeAction(combatId: ParameterCombatId, input: ProposeActionInput): Promise<ProposedAction>;
  updatePendingAction(
    combatId: ParameterCombatId,
    actionId: ParameterActionId,
    input: UpdatePendingActionInput,
  ): Promise<ActionResolutionGm>;
  applyAction(
    combatId: ParameterCombatId,
    actionId: ParameterActionId,
  ): Promise<ActionResolutionGm>;
  cancelAction(combatId: ParameterCombatId, actionId: ParameterActionId): Promise<ProposedAction>;
  undoAction(combatId: ParameterCombatId, actionId: ParameterActionId): Promise<ActionResolutionGm>;
}
