// Overgenomen uit weirdgloop/osrs-dps-calc@69eb3b4 (GPL-3.0): src/state/CalcStore.ts (selectie)
// Niet met de hand wijzigen: werk bij met `npm run vendor-engine`.
import UserIssueType from '../enums/UserIssueType';

export interface UserIssue {
  type: UserIssueType;
  message: string;
}
