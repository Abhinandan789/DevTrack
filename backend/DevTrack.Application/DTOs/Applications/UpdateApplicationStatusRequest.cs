using DevTrack.Domain.Enums;

namespace DevTrack.Application.DTOs.Applications;

public class UpdateApplicationStatusRequest
{
    public ApplicationStatus Status { get; set; }
    public string? Notes { get; set; }
}
