using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Application
{
    public class ApplicationService : IApplicationService
    {
        private readonly IApplicationRepository _applicationRepository;
        
        public ApplicationService(IApplicationRepository applicationRepository)
        {
            _applicationRepository = applicationRepository;
        }
        public async Task<ApplicationResponse> ApplyAsync(Guid userId, CreateApplicationRequest request, CancellationToken cancellationToken)
        {
            if (request == null)
                throw new ArgumentNullException(nameof(request));
            if(userId == Guid.Empty)
                throw new ArgumentException("User ID cannot be empty.", nameof(userId));
            if(request.JobId == Guid.Empty)
                throw new ArgumentException("Job ID cannot be empty.", nameof(request.JobId));

            var existingApplication = await _applicationRepository.GetByUserIdAndJobIdAsync(userId, request.JobId, cancellationToken);
            if (existingApplication != null)
                throw new InvalidOperationException("You have already applied for this job.");

            var applicationEntity = new DevTrack.Domain.Entities.Application
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                JobId = request.JobId,
                Notes = request.Notes,
                AppliedAt = DateTime.UtcNow,
                Status = ApplicationStatus.Applied
            };

            var application = await _applicationRepository.CreateAsync(applicationEntity ,cancellationToken);

            return new ApplicationResponse
            {
                Id = application.Id,
                JobId = application.JobId,
                Title = application.Job?.Title ?? string.Empty,
                Company = application.Job?.Company ?? string.Empty,
                Status = application.Status,
                AppliedAt = application.AppliedAt,
                InterviewDate = application.InterviewDate,
                Notes = application.Notes
            };
        }

        public async Task DeleteApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User ID cannot be empty.", nameof(userId));
            if (applicationId == Guid.Empty)
                throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
            if (applicationId == Guid.Empty)
                throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));

            var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
            if (existingApplication == null)
                throw new InvalidOperationException("Application not found.");
            if (existingApplication.UserId != userId)
                throw new UnauthorizedAccessException("You do not own this application.");

            await _applicationRepository.DeleteAsync(existingApplication, cancellationToken);
        }

        public async Task<List<ApplicationResponse>> GetApplicationsAsync(Guid userId, CancellationToken cancellationToken)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User ID cannot be empty.", nameof(userId));

            var applications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);

            return applications.Select(a => new ApplicationResponse
            {
                Id = a.Id,
                JobId = a.JobId,
                Title = a.Job?.Title ?? string.Empty,
                Company = a.Job?.Company ?? string.Empty,
                Status = a.Status,
                AppliedAt = a.AppliedAt,
                InterviewDate = a.InterviewDate,
                Notes = a.Notes
            }).ToList();
        }

        public async Task<ApplicationResponse> GetApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User ID cannot be empty.", nameof(userId));
            if (applicationId == Guid.Empty)
                throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
            var application = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
            if (application == null || application.UserId != userId)
                throw new InvalidOperationException("Application not found or you do not have access to it.");
            return new ApplicationResponse
            {
                Id = application.Id,
                JobId = application.JobId,
                Title = application.Job?.Title ?? string.Empty,
                Company = application.Job?.Company ?? string.Empty,
                Status = application.Status,
                AppliedAt = application.AppliedAt,
                InterviewDate = application.InterviewDate,
                Notes = application.Notes
            };
        }

        public async Task<ApplicationResponse> UpdateStatusAsync(Guid userId, Guid applicationId, UpdateApplicationStatusRequest request, CancellationToken cancellationToken)
        {
            if (userId == Guid.Empty)
                throw new ArgumentException("User ID cannot be empty.", nameof(userId));

            if (applicationId == Guid.Empty)
                throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));

            var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);

            if (existingApplication == null)
                throw new InvalidOperationException("Application not found.");

            if (existingApplication.UserId != userId)
                throw new UnauthorizedAccessException("You do not own this application.");

            existingApplication.Status = request.Status;
            existingApplication.InterviewDate = request.Status == ApplicationStatus.Interview
                ? NormalizeInterviewDate(request.InterviewDate)
                : null;
            existingApplication.Notes = request.Notes;

            var updated = await _applicationRepository.UpdateAsync(existingApplication, cancellationToken);

            return new ApplicationResponse
            {
                Id = updated.Id,
                JobId = updated.JobId,
                Title = updated.Job?.Title ?? string.Empty,
                Company = updated.Job?.Company ?? string.Empty,
                Status = updated.Status,
                AppliedAt = updated.AppliedAt,
                InterviewDate = updated.InterviewDate,
                Notes = updated.Notes
            };
        }

        private static DateTime? NormalizeInterviewDate(DateTime? interviewDate)
        {
            if (!interviewDate.HasValue)
            {
                return null;
            }

            var value = interviewDate.Value;

            return value.Kind switch
            {
                DateTimeKind.Utc => value,
                DateTimeKind.Local => value.ToUniversalTime(),
                _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
            };
        }
    }
}
