import { SetupError } from "../setupError.ts";

export async function reportSuccess(command: Promise<boolean>): Promise<void> {
  const succeeded = await command.catch((error) => {
    if (!(error instanceof SetupError)) throw error;
    console.error(error.message);
    return false;
  });

  if (!succeeded) process.exitCode = 1;
}
