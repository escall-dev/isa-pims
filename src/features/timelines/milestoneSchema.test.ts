import { describe, expect, it } from 'vitest';
import { validateMilestoneForm } from './milestoneSchema';

describe('validateMilestoneForm', () => {
  const validProjectId = '11111111-1111-4111-8111-111111111111';

  it('accepts valid milestone input', () => {
    const result = validateMilestoneForm({
      project_id: validProjectId,
      title: '  UAT Sign-off  ',
      milestone_type: 'approval',
      due_date: '2027-02-15',
      status: 'pending',
    });

    expect(result).toEqual({
      success: true,
      data: {
        project_id: validProjectId,
        title: 'UAT Sign-off',
        milestone_type: 'approval',
        due_date: '2027-02-15',
        status: 'pending',
      },
    });
  });

  it('rejects invalid project UUID and blank title', () => {
    const result = validateMilestoneForm({
      project_id: 'not-a-uuid',
      title: '  ',
      milestone_type: 'deliverable',
      due_date: '',
      status: 'in_progress',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.project_id).toBe('Select a valid project.');
      expect(result.errors.title).toBe('Milestone title is required.');
    }
  });
});
