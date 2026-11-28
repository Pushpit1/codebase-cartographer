import CartographerApp from "../CartographerApp";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Workbench — Codebase Cartographer",
  description:
    "Interactive engineering workbench: AST dependency graph, Feature Lab, Security Scan, Debugging, and Git Intelligence.",
};

export default function WorkbenchPage() {
  return (
    <CartographerApp
      defaultRepoPath={process.env.NEXT_PUBLIC_DEFAULT_REPO ?? ""}
    />
  );
}
