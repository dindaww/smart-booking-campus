import AboutPage from '../../legacy-pages/AboutPage'

export const metadata = {
  title: 'About',
  description: 'Learn about Smart Campus room booking and how it helps the Undiksha community find campus spaces.',
  alternates: { canonical: '/about' },
  openGraph: {
    type: 'website',
    title: 'About Smart Campus',
    description: 'Learn about Smart Campus room booking and how it helps the Undiksha community find campus spaces.',
    url: '/about'
  },
}
export default
function Page() {
   return <AboutPage /> }