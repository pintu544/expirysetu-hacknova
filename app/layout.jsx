import "./styles.css";

export const metadata = {
  title: "ExpirySetu | Pharmacy stock dashboard",
  description: "A practical pharmacy counter dashboard for tracking expiry dates and batch actions.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
