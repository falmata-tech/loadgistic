import { AppLink } from './app-link';
import { Card, Title, Copy } from './ui';
export function ProfileSetup({ published }: { published: boolean | null | undefined }) {
  if (published !== false) return null;
  return <Card><Title message={"Make your vehicles discoverable"}/><Copy message={"Publish your profile so customers can see the eligible vehicles you share."}/><AppLink href="/profile" style={{ paddingVertical: 12, color: '#155eef' }} message={"Set up transporter profile"}/></Card>;
}
