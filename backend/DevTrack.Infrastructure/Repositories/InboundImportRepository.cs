using DevTrack.Application.Interfaces;
using DevTrack.Domain.Entities;
using DevTrack.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace DevTrack.Infrastructure.Repositories;

/// <summary>
/// EF Core repository for inbound Resend email import items and forwarding tokens.
/// </summary>
public class InboundImportRepository : IInboundImportRepository
{
    private readonly AppDbContext _context;

    public InboundImportRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetUserByInboundTokenAsync(string token, CancellationToken cancellationToken = default)
    {
        var normalized = token.Trim().ToLowerInvariant();
        return await _context.Users.FirstOrDefaultAsync(u => u.InboundEmailToken == normalized, cancellationToken);
    }

    public async Task EnsureInboundTokenAsync(Guid userId, string token, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is not null && string.IsNullOrWhiteSpace(user.InboundEmailToken))
        {
            user.InboundEmailToken = token.Trim().ToLowerInvariant();
            await _context.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<bool> ExistsByMessageIdAsync(Guid userId, string messageId, CancellationToken cancellationToken = default)
    {
        return await _context.InboundEmailImports.AnyAsync(
            item => item.UserId == userId && item.MessageId == messageId,
            cancellationToken);
    }

    public async Task<InboundEmailImport> CreateAsync(InboundEmailImport entity, CancellationToken cancellationToken = default)
    {
        await _context.InboundEmailImports.AddAsync(entity, cancellationToken);
        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }

    public async Task<InboundEmailImport?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await _context.InboundEmailImports.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
    }

    public async Task<List<InboundEmailImport>> GetByUserIdAsync(
        Guid userId,
        string? reviewState,
        CancellationToken cancellationToken = default)
    {
        var query = _context.InboundEmailImports.Where(item => item.UserId == userId);

        if (!string.IsNullOrWhiteSpace(reviewState) &&
            !string.Equals(reviewState, "All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(item => item.ReviewState == reviewState);
        }

        return await query
            .OrderByDescending(item => item.EmailDate)
            .ThenByDescending(item => item.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<InboundEmailImport> UpdateAsync(InboundEmailImport entity, CancellationToken cancellationToken = default)
    {
        _context.InboundEmailImports.Update(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }
}
