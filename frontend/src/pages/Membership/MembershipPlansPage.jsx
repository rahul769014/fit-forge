import PublicLayout from '../../components/layout/PublicLayout.jsx';
import MembershipPlansContent from '../../components/membership/MembershipPlansContent.jsx';

export default function MembershipPlansPage() {
  return (
    <PublicLayout>
      <MembershipPlansContent inPortal={false} />
    </PublicLayout>
  );
}
