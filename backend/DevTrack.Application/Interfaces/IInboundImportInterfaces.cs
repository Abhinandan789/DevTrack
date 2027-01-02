using DevTrack.Application.DTOs.Applications;
using DevTrack.Application.DTOs.Imports;
using DevTrack.Domain.Entities;

namespace DevTrack.Application.Interfaces;

public interface IInboundImportRepository
{
    Task<User?> GetUserByInboundTokenAsync(string token, CancellationToken cancellationToken = default);
    Task EnsureInboundTokenAsync(Guid userId, string token, CancellationToken cancellationToken = default);
    Task<bool> ExistsByMessageIdAsync(Guid userId, string messageId, CancellationToken cancellationToken = default);
    Task<InboundEmailImport> CreateAsync(InboundEmailImport entity, CancellationToken cancellationToken = default);
    Task<InboundEmailImport?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<List<InboundEmailImport>> GetByUserIdAsync(Guid userId, string? reviewState, CancellationToken cancellationToken = default);
    Task<InboundEmailImport> UpdateAsync(InboundEmailImport entity, CancellationToken cancellationToken = default);
}

public interface IResendInboundClient
{
    bool IsConfigured { get; }
    Task<ReceivedEmailPayload?> GetReceivedEmailAsync(string emailId, CancellationToken cancellationToken = default);
}

public interface IWebhookSignatureVerifier
{
    bool IsConfigured { get; }
    bool Verify(string rawBody, string? svixId, string? svixTimestamp, string? svixSignature);
}

public interface IInboundImportService
{
    Task<InboundForwardingAddressResponse> GetForwardingAddressAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<WebhookProcessResult> ProcessResendWebhookAsync(string rawBody, string? svixId, string? svixTimestamp, string? svixSignature, CancellationToken cancellationToken = default);
    Task<List<InboundImportItemDto>> GetImportsAsync(Guid userId, string? reviewState = null, CancellationToken cancellationToken = default);
    Task<EmailImportResultResponse> AcceptImportAsync(Guid userId, Guid importId, AcceptInboundImportRequest request, CancellationToken cancellationToken = default);
    Task<InboundImportItemDto> IgnoreImportAsync(Guid userId, Guid importId, CancellationToken cancellationToken = default);
}
