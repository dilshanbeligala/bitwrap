import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'CodeWrap — Your Year in Code',description:'Discover your annual GitHub or Bitbucket activity story.'};
export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}