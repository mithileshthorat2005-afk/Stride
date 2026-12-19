import { Container } from "./Container";

/**
 * Persistent attribution footer. It is fixed to the viewport bottom, and the
 * page layout reserves matching bottom padding so it never covers content.
 */
export function Footer() {
  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)]">
      <Container>
        <p className="py-3 text-center text-xs leading-4 text-muted">
          Made with ❤️ by Mithilesh Thorat
        </p>
      </Container>
    </footer>
  );
}
