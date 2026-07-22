using Quartz;

namespace SCALE.Jobs
{
    public class RemoveTempFolderJob : IJob
    {
        private ILogger<RemoveTempFolderJob> _logger;

        public RemoveTempFolderJob(ILogger<RemoveTempFolderJob> logger)
        {
            _logger = logger;
        }

        public async Task Execute(IJobExecutionContext context)
        {
            try
            {
                if (Directory.Exists(Directory.GetCurrentDirectory() + "/FileUploads/temp"))
                    Directory.Delete(Directory.GetCurrentDirectory() + "/FileUploads/temp", true);
                _logger.LogInformation("Successfully cleaned up temp folder");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "An error occurred during temp folder cleanup.");
                throw;
            }
        }
    }
}
