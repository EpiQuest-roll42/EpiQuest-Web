import { DetailList } from '../../components/DetailList';
import { useSession } from '../../viewModels/useSession';

export function EmailSetting() {
  const { user } = useSession();

  return <DetailList details={[{ term: 'Adresse e-mail', value: user?.email ?? null }]} />;
}
