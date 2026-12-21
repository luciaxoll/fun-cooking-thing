import '@fontsource-variable/nunito';
import './styles.css';

export const metadata = { title: 'Little Kitchen', description: 'A cooking journal with a little pet to grow alongside you.' };

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
