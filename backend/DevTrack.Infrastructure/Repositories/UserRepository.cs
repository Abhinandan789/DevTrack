using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace DevTrack.Infrastructure.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AppDbContext _context;

    public UserRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task AddAsync(User user)
    {
        await _context.Users.AddAsync(user);
        await _context.SaveChangesAsync();
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        return await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
    }

    public async Task<List<SavedJob>> GetSavedJobsAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _context.SavedJobs.Where(sj => sj.UserId == userId).ToListAsync(cancellationToken);
    }

    public async Task<bool> RemoveSavedJobAsync(Guid userId, Guid jobId, CancellationToken cancellationToken)
    {
        return await _context.SavedJobs.Where(sj => sj.UserId == userId && sj.JobId == jobId)
            .ExecuteDeleteAsync(cancellationToken) > 0;
    }

    public async Task SaveJobAsync(Guid userId, SavedJob job, CancellationToken cancellationToken)
    {
        var existingJob = await _context.SavedJobs.FirstOrDefaultAsync(sj => sj.UserId == userId && sj.JobId == job.JobId, cancellationToken);

        if(existingJob != null)
        {
            existingJob.SavedAt = job.SavedAt;
            _context.SavedJobs.Update(existingJob);
        }
        else
        {
            await _context.SavedJobs.AddAsync(job, cancellationToken);
        }
        await _context.SaveChangesAsync(cancellationToken);
    }
}
