interface Props {
  message: string;
}

export default function WelcomeScreen({ message }: Props) {
  return (
    <div className="h-full flex items-center justify-center bg-white">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-gray-700 mb-2">{message}</h1>
        <p className="text-gray-400">请从左侧选择一个项目，或新建项目开始</p>
      </div>
    </div>
  );
}
