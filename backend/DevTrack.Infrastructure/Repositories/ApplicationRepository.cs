using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Infrastructure.Repositories;

/// <summary>
/// EF Core repository for job applications, including reminder queries.
/// </summary>
public class ApplicationRepository : IApplicationRepository
{
    private readonly AppDbContext _context;

    public ApplicationRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ApplicationEntity> CreateAsync(ApplicationEntity application, CancellationToken cancellationToken)
    {
        await _context.Applications.AddAsync(application, cancellationToken);
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new InvalidOperationException("You have already applied for this job.", ex);
        }

        return application;
    }

    public async Task<List<ApplicationEntity>> GetByUserIdAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.Applications
            .Include(application => application.Job)
            .Where(application => application.UserId == userId)
            .ToListAsync(cancellationToken);
    }

    public async Task<ApplicationEntity?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return await _context.Applications
            .Include(application => application.Job)
            .FirstOrDefaultAsync(application => application.Id == id, cancellationToken);
    }

    public async Task<ApplicationEntity?> GetByUserIdAndJobIdAsync(Guid userId, Guid jobId, CancellationToken cancellationToken)
    {
        return await _context.Applications
            .Include(application => application.Job)
            .FirstOrDefaultAsync(application => application.UserId == userId && application.JobId == jobId, cancellationToken);
    }

    public async Task<ApplicationEntity> UpdateAsync(ApplicationEntity application, CancellationToken cancellationToken)
    {
        _context.Applications.Update(application);
        await _context.SaveChangesAsync(cancellationToken);

        return application;
    }

    public async Task DeleteAsync(ApplicationEntity application, CancellationToken cancellationToken)
    {
        _context.Applications.Remove(application);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task AddHistoryAsync(ApplicationStatusHistory entry, CancellationToken cancellationToken)
    {
        await _context.ApplicationStatusHistories.AddAsync(entry, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<ApplicationStatusHistory>> GetHistoryAsync(Guid applicationId, CancellationToken cancellationToken)
    {
        return await _context.ApplicationStatusHistories
            .Where(history => history.ApplicationId == applicationId)
            .OrderByDescending(history => history.ChangedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<List<ApplicationEntity>> GetInterviewRemindersDueAsync(DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken)
    {
        return await _context.Applications
            .Include(application => application.User)
            .Include(application => application.Job)
            .Where(application => application.Status == Domain.Enums.ApplicationStatus.Interview)
            .Where(application => application.InterviewDate >= fromUtc && application.InterviewDate <= toUtc)
            .Where(application => application.LastInterviewReminderSentAt == null)
            .ToListAsync(cancellationToken);
    }

    public async Task<List<ApplicationEntity>> GetFollowUpRemindersDueAsync(DateTime appliedBeforeUtc, CancellationToken cancellationToken)
    {
        return await _context.Applications
            .Include(application => application.User)
            .Include(application => application.Job)
            .Where(application => application.Status == Domain.Enums.ApplicationStatus.Applied)
            .Where(application => application.AppliedAt <= appliedBeforeUtc)
            .Where(application => application.LastFollowUpReminderSentAt == null)
            .ToListAsync(cancellationToken);
    }

    public async Task MarkRemindersSentAsync(IReadOnlyCollection<ApplicationEntity> applications, CancellationToken cancellationToken)
    {
        if (applications.Count == 0)
        {
            return;
        }

        // The entities are already tracked by this scoped DbContext (they were
        // returned by the query methods above) and the ReminderService has set
        // the reminder timestamps on them, so a simple SaveChanges persists the
        // flags. A single-instance deployment is assumed; see ReminderWorker.
        await _context.SaveChangesAsync(cancellationToken);
    }
}
