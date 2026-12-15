import { REPOSITORY, SITE_NAME } from "../site";

export default function Page() {
  return (
    <main>
      <h1>{SITE_NAME}</h1>
      <p>In development. No laboratories are available yet.</p>
      <p>
        <a href={REPOSITORY}>Source code on GitHub</a>
      </p>
    </main>
  );
}
