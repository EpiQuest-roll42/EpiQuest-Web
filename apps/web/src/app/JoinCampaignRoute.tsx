import { useLocation } from 'react-router';
import { JoinCampaignView } from '../views/JoinCampaignView';

export function JoinCampaignRoute() {
  const { hash } = useLocation();
  return <JoinCampaignView key={hash} />;
}
