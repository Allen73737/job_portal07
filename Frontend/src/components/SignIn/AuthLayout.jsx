import Logo from '../Logo';

/** Two-column frame shared by the three sign-in screens. */
export default function AuthLayout({ headline, text, image, children }) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12 sm:px-6">{children}</div>
      <aside className="flex flex-col bg-mark text-on-mark max-lg:hidden">
        <div className="flex-1 px-12 pb-10 pt-20">
          <Logo className="logo-ink mb-8 size-20" />
          <p className="max-w-md font-display text-5xl font-bold leading-[1.05] tracking-[-0.02em]">{headline}</p>
          <p className="mt-4 max-w-sm text-lg">{text}</p>
        </div>
        {image && <img src={image} alt="" width="1000" height="600" decoding="async" className="h-[45%] w-full object-cover" />}
      </aside>
    </div>
  );
}
