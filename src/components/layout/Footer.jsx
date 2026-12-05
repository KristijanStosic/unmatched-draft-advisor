const linkClass = "font-medium text-amber-300 underline underline-offset-2 hover:text-amber-200";

export default function Footer() {
  return (
    <footer className="border-t border-zinc-800 bg-zinc-950 px-4 py-6 text-center text-xs leading-5 text-zinc-400">
      <div className="mx-auto max-w-4xl">
        <p>
          UMDA is an unofficial fan project, made for personal use and practices. Unmatched and all related art and trademarks belong to{" "}
          <a href="https://restorationgames.com/" target="_blank" rel="noreferrer" className={linkClass}>Restoration Games.</a>
        </p>
        <p>
          Data rights are retained by{" "}
          <a href="https://tabletopleague.com" target="_blank" rel="noreferrer" className={linkClass}>Tabletop League</a>
          . Statistics may be used free of charge for personal, community, and other non-commercial purposes.
        </p>
      </div>
    </footer>
  );
}
