export default function Estado({mensaje, error = false}) {
  return <p role={error ? 'alert' : 'status'} className={error ? 'error' : 'estado'}>{mensaje}</p>;
}
