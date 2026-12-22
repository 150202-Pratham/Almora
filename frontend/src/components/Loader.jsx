const SIZES = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-9 w-9 border-[3px]',
  xl: 'h-12 w-12 border-4',
};

const Loader = ({ size = 'md', fullScreen = false }) => {
  const spinner = (
    <span
      role="status"
      aria-label="Loading"
      className={`${SIZES[size] || SIZES.md} inline-block animate-spin rounded-full border-accent border-t-transparent`}
    />
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-canvas/80 backdrop-blur-sm">
        {spinner}
      </div>
    );
  }

  return <div className="flex items-center justify-center p-4">{spinner}</div>;
};

export default Loader;
