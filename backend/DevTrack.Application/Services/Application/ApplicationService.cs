using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Domain.Enums;

namespace DevTrack.Application.Services.Application;

/// <summary>
/// Manages creating, retrieving, updating, and deleting job applications.
/// </summary>
public class ApplicationService : IApplicationService
{
    private readonly IApplicationRepository _applicationRepository;
    private readonly IUserRepository _userRepository;

    public ApplicationService(
        IApplicationRepository applicationRepository,
        IUserRepository userRepository)
    {
        _applicationRepository = applicationRepository;
        _userRepository = userRepository;
    }

    public async Task<ApplicationResponse> ApplyAsync(
        Guid userId,
        CreateApplicationRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (request.JobId == Guid.Empty)
        {
            throw new ArgumentException("Job ID cannot be empty.", nameof(request.JobId));
        }

        var jobId = await EnsureJobExistsAsync(request, cancellationToken);

        var existingApplication = await _applicationRepository.GetByUserIdAndJobIdAsync(
            userId,
            jobId,
            cancellationToken);

        if (existingApplication is not null)
        {
            throw new InvalidOperationException("You have already applied for this job.");
        }

        var now = DateTime.UtcNow;
        var applicationEntity = new DevTrack.Domain.Entities.Application
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            JobId = jobId,
            Notes = request.Notes,
            AppliedAt = now,
            UpdatedAt = now,
            Status = ApplicationStatus.Applied
        };

        var application = await _applicationRepository.CreateAsync(applicationEntity, cancellationToken);

        return new ApplicationResponse
        {
            Id = application.Id,
            JobId = application.JobId,
            Title = application.Job?.Title ?? request.Title ?? string.Empty,
            Company = application.Job?.Company ?? request.Company ?? string.Empty,
            Status = application.Status,
            AppliedAt = application.AppliedAt,
            UpdatedAt = application.UpdatedAt,
            InterviewDate = application.InterviewDate,
            Notes = application.Notes
        };
    }

    public async Task DeleteApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
        if (existingApplication is null)
        {
            throw new InvalidOperationException("Application not found.");
        }

        if (existingApplication.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this application.");
        }

        await _applicationRepository.DeleteAsync(existingApplication, cancellationToken);
    }

    public async Task<List<ApplicationResponse>> GetApplicationsAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        var applications = await _applicationRepository.GetByUserIdAsync(userId, cancellationToken);

        return applications.Select(MapResponse).ToList();
    }

    public async Task<ApplicationResponse> GetApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var application = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);
        if (application is null || application.UserId != userId)
        {
            throw new InvalidOperationException("Application not found or you do not have access to it.");
        }

        return MapResponse(application);
    }

    public async Task<ApplicationResponse> UpdateStatusAsync(
        Guid userId,
        Guid applicationId,
        UpdateApplicationStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User ID cannot be empty.", nameof(userId));
        }

        if (applicationId == Guid.Empty)
        {
            throw new ArgumentException("Application ID cannot be empty.", nameof(applicationId));
        }

        var existingApplication = await _applicationRepository.GetByIdAsync(applicationId, cancellationToken);

        if (existingApplication is null)
        {
            throw new InvalidOperationException("Application not found.");
        }

        if (existingApplication.UserId != userId)
        {
            throw new UnauthorizedAccessException("You do not own this application.");
        }

        var nextInterviewDate = request.Status == ApplicationStatus.Interview
            ? NormalizeInterviewDate(request.InterviewDate)
            : null;

        if (nextInterviewDate != existingApplication.InterviewDate)
        {
            existingApplication.LastInterviewReminderSentAt = null;
        }

        existingApplication.Status = request.Status;
        existingApplication.InterviewDate = nextInterviewDate;
        existingApplication.Notes = request.Notes;
        existingApplication.UpdatedAt = DateTime.UtcNow;

        var updated = await _applicationRepository.UpdateAsync(existingApplication, cancellationToken);

        return MapResponse(updated);
    }

    private static ApplicationResponse MapResponse(DevTrack.Domain.Entities.Application application)
    {
        return new ApplicationResponse
        {
            Id = application.Id,
            JobId = application.JobId,
            Title = application.Job?.Title ?? string.Empty,
            Company = application.Job?.Company ?? string.Empty,
            Status = application.Status,
            AppliedAt = application.AppliedAt,
            UpdatedAt = application.UpdatedAt,
            InterviewDate = application.InterviewDate,
            Notes = application.Notes
        };
    }

    private async Task<Guid> EnsureJobExistsAsync(CreateApplicationRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title) ||
            string.IsNullOrWhiteSpace(request.Company) ||
            string.IsNullOrWhiteSpace(request.Location) ||
            string.IsNullOrWhiteSpace(request.Url))
        {
            return request.JobId;
        }

        var job = new Job
        {
            Id = request.JobId,
            ExternalId = request.JobId.ToString(),
            Source = string.IsNullOrWhiteSpace(request.Source) ? "Unknown" : request.Source,
            Title = request.Title,
            Company = request.Company,
            Location = request.Location,
            Url = request.Url,
            CreatedAt = DateTime.UtcNow
        };

        await _userRepository.UpsertJobAsync(job, cancellationToken);
        return job.Id;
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
