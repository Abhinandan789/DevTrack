using DevTrack.Application.Interfaces;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using ApplicationEntity = DevTrack.Domain.Entities.Application;

namespace DevTrack.Infrastructure.Repositories;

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
        await _context.SaveChangesAsync(cancellationToken);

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
}
