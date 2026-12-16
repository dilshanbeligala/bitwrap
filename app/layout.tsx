import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'BITwrap — Your Year in Code',description:'Discover your annual GitHub contribution story.'};
export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}