import PortalLayout from '../../components/layout/PortalLayout.jsx';
import MembershipPlansContent from '../../components/membership/MembershipPlansContent.jsx';

/**
 * Member portal plans page that keeps the Member Sidebar visible
 * while browsing or selecting membership/renewal plans.
 */
export default function MemberPlansPage() {
  return (
    <PortalLayout>
      <MembershipPlansContent inPortal />
    </PortalLayout>
  );
}
