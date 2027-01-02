using DevTrack.Application.DTOs.Applications;

namespace DevTrack.Application.Interfaces;

public interface IApplicationService
{
    Task<ApplicationResponse> ApplyAsync(Guid userId, CreateApplicationRequest request, CancellationToken cancellationToken = default);
    Task<List<ApplicationResponse>> GetApplicationsAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<ApplicationResponse> GetApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken = default);
    Task<ApplicationResponse> UpdateStatusAsync(Guid userId, Guid applicationId, UpdateApplicationStatusRequest updateRequest, CancellationToken cancellationToken = default);
    Task DeleteApplicationAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken = default);
    Task<List<ApplicationHistoryResponse>> GetHistoryAsync(Guid userId, Guid applicationId, CancellationToken cancellationToken = default);
    Task<CsvImportPreviewResponse> PreviewCsvImportAsync(Guid userId, string csvContent, CancellationToken cancellationToken = default);
    Task<CsvImportResultResponse> ImportCsvAsync(Guid userId, CsvImportConfirmRequest request, CancellationToken cancellationToken = default);
    Task<EmailImportPreviewResponse> PreviewEmailImportAsync(Guid userId, IReadOnlyList<(string FileName, string Content)> files, CancellationToken cancellationToken = default);
    Task<EmailImportResultResponse> ImportEmailsAsync(Guid userId, EmailImportConfirmRequest request, CancellationToken cancellationToken = default);
}
