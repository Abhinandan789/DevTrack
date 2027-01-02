using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DevTrack.Infrastructure.Repositories;

/// <summary>
/// EF Core repository for user accounts, saved jobs, saved searches and profiles.
/// </summary>
public class UserRepository : IUserRepository
{
    private readonly AppDbContext _context;

    public UserRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(User user, CancellationToken cancellationToken)
    {
        await _context.Users.AddAsync(user, cancellationToken);
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            throw new InvalidOperationException("User already exists.", ex);
        }
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        var normalizedEmail = email.Trim().ToLower();
        return await _context.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail);
    }

    public async Task<List<SavedJob>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.SavedJobs.Include(sj => sj.Job).Where(sj => sj.UserId == userId).ToListAsync(cancellationToken);
    }

    public async Task<bool> RemoveSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken)
    {
        return await _context.SavedJobs.Where(sj => sj.UserId == userId && sj.JobId == jobId)
            .ExecuteDeleteAsync(cancellationToken) > 0;
    }

    public async Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return await _context.Users.FindAsync([id], cancellationToken);
    }

    public async Task UpsertJobAsync(Job job, CancellationToken cancellationToken)
    {
        // Match by Id first, then (Source, Url) so legacy MD5-derived rows are reused
        // instead of creating duplicate logical jobs after the SHA-256 ID switch.
        var existingJob = await _context.Jobs.FirstOrDefaultAsync(
            j => j.Id == job.Id || (!string.IsNullOrWhiteSpace(job.Url) && j.Source == job.Source && j.Url == job.Url),
            cancellationToken);

        if (existingJob is null)
        {
            await _context.Jobs.AddAsync(job, cancellationToken);
        }
        else
        {
            job.Id = existingJob.Id;
            existingJob.Title = job.Title;
            existingJob.Company = job.Company;
            existingJob.Location = job.Location;
            existingJob.Url = job.Url;
            existingJob.Source = job.Source;
            existingJob.ExternalId = job.ExternalId;
            existingJob.Salary = job.Salary;
            existingJob.Tags = job.Tags;
            existingJob.PostedDate = job.PostedDate;
            existingJob.Description = job.Description;
            existingJob.Category = job.Category;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task CreateJobAsync(Job job, CancellationToken cancellationToken)
    {
        // Insert a dedicated job record without matching/overwriting shared rows by URL.
        await _context.Jobs.AddAsync(job, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<SavedSearch>> GetSavedSearchesAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.SavedSearches
            .Where(search => search.UserId == userId)
            .ToListAsync(cancellationToken);
    }

    public async Task AddSavedSearchAsync(SavedSearch search, CancellationToken cancellationToken)
    {
        await _context.SavedSearches.AddAsync(search, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> RemoveSavedSearchAsync(Guid userId, Guid searchId, CancellationToken cancellationToken)
    {
        return await _context.SavedSearches
            .Where(search => search.UserId == userId && search.Id == searchId)
            .ExecuteDeleteAsync(cancellationToken) > 0;
    }

    public async Task<UserProfile?> GetProfileAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.UserProfiles.FirstOrDefaultAsync(profile => profile.UserId == userId, cancellationToken);
    }

    public async Task<UserProfile?> GetProfileMetaAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.UserProfiles
            .Where(profile => profile.UserId == userId && profile.ResumeFileName != "")
            .Select(profile => new UserProfile
            {
                Id = profile.Id,
                UserId = profile.UserId,
                ResumeFileName = profile.ResumeFileName,
                ResumeContentType = profile.ResumeContentType,
                UpdatedAt = profile.UpdatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task UpsertProfileAsync(UserProfile profile, CancellationToken cancellationToken)
    {
        var existing = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == profile.UserId, cancellationToken);

        if (existing is null)
        {
            await _context.UserProfiles.AddAsync(profile, cancellationToken);
        }
        else
        {
            existing.ResumeFileName = profile.ResumeFileName;
            existing.ResumeContentType = profile.ResumeContentType;
            existing.ResumeData = profile.ResumeData;
            existing.UpdatedAt = profile.UpdatedAt;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpsertProfileDetailsAsync(UserProfile profile, CancellationToken cancellationToken)
    {
        var existing = await _context.UserProfiles.FirstOrDefaultAsync(p => p.UserId == profile.UserId, cancellationToken);

        if (existing is null)
        {
            profile.ResumeFileName = string.Empty;
            profile.ResumeContentType = string.Empty;
            profile.ResumeData = Array.Empty<byte>();
            await _context.UserProfiles.AddAsync(profile, cancellationToken);
        }
        else
        {
            existing.FullName = profile.FullName;
            existing.ContactEmail = profile.ContactEmail;
            existing.Phone = profile.Phone;
            existing.ResumeSummary = profile.ResumeSummary;
            existing.CoverLetter = profile.CoverLetter;
            existing.UpdatedAt = profile.UpdatedAt;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> RemoveProfileAsync(Guid userId, CancellationToken cancellationToken)
    {
        var existing = await _context.UserProfiles
            .FirstOrDefaultAsync(profile => profile.UserId == userId, cancellationToken);

        if (existing is null)
        {
            return false;
        }

        var hasDetails =
            !string.IsNullOrEmpty(existing.FullName) ||
            !string.IsNullOrEmpty(existing.ContactEmail) ||
            !string.IsNullOrEmpty(existing.Phone) ||
            !string.IsNullOrEmpty(existing.ResumeSummary) ||
            !string.IsNullOrEmpty(existing.CoverLetter);

        if (hasDetails)
        {
            existing.ResumeFileName = string.Empty;
            existing.ResumeContentType = string.Empty;
            existing.ResumeData = Array.Empty<byte>();
            existing.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            _context.UserProfiles.Remove(existing);
        }

        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task SaveJobAsync(Guid userId, SavedJob job, CancellationToken cancellationToken)
    {
        var existingJob = await _context.SavedJobs.FirstOrDefaultAsync(sj => sj.UserId == userId && sj.JobId == job.JobId, cancellationToken);

        if(existingJob != null)
        {
            existingJob.SavedAt = job.SavedAt;
        }
        else
        {
            job.UserId = userId;
            await _context.SavedJobs.AddAsync(job, cancellationToken);
        }

        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Concurrent save for the same (UserId, JobId): treat as idempotent.
            _context.Entry(job).State = EntityState.Detached;
            var winner = await _context.SavedJobs
                .FirstOrDefaultAsync(sj => sj.UserId == userId && sj.JobId == job.JobId, cancellationToken);
            if (winner is not null)
            {
                winner.SavedAt = job.SavedAt;
                await _context.SaveChangesAsync(cancellationToken);
            }
        }
    }
}
