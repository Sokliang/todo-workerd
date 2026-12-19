using System.Diagnostics;
using System.ServiceProcess;

internal static class Program
{
    private static void Main()
    {
        ServiceBase.Run(new TodoPlatformService());
    }
}

internal sealed class TodoPlatformService : ServiceBase
{
    private readonly string root;
    private readonly string logFile;

    public TodoPlatformService()
    {
        ServiceName = "TodoPlatform";
        CanStop = true;
        CanShutdown = true;
        AutoLog = true;

        root = Directory.GetParent(
            Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory)
        )?.FullName
            ?? throw new InvalidOperationException("Todo Platform root is unavailable.");
        logFile = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            "TodoPlatform",
            "service.log"
        );
    }

    protected override void OnStart(string[] args)
    {
        RunBatch("start.bat", "start");
    }

    protected override void OnStop()
    {
        RunBatch("stop.bat", "stop");
    }

    protected override void OnShutdown()
    {
        OnStop();
    }

    private void RunBatch(string batchName, string operation)
    {
        var batch = Path.Combine(root, batchName);
        var startInfo = new ProcessStartInfo
        {
            FileName = Environment.GetFolderPath(Environment.SpecialFolder.System)
                + @"\cmd.exe",
            Arguments = "/d /c \"\"" + batch + "\"\"",
            WorkingDirectory = root,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = false,
            RedirectStandardError = false,
        };

        using var process = Process.Start(startInfo)
            ?? throw new InvalidOperationException($"Unable to start {batchName}.");

        process.WaitForExit(30000);

        if (!process.HasExited)
        {
            process.Kill(true);
            throw new System.TimeoutException(
                $"{batchName} did not finish within 30 seconds."
            );
        }

        var message = $"{DateTime.Now:o} {operation}: exit {process.ExitCode}\n";
        AppendLog(message);

        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException(
                $"{batchName} failed with exit code {process.ExitCode}."
            );
        }
    }

    private void AppendLog(string message)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(logFile)!);
            File.AppendAllText(logFile, message);
        }
        catch (Exception error)
        {
            EventLog.WriteEntry(
                "TodoPlatform",
                $"Unable to write service log: {error}",
                EventLogEntryType.Error
            );
        }
    }
}
