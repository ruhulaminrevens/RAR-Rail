/** The member's photo, or the first letter of the name. */
export function Avatar({ name, photo, size = 34 }: { name: string; photo?: string | null; size?: number }) {
  const box = { width: size, height: size, fontSize: size * 0.42 };
  return photo ? (
    <img className="ava" src={photo} alt="" style={box} />
  ) : (
    <span className="ava" style={box} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
