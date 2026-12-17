import { Label, Tooltip } from '@patternfly/react-core';
import { RhUiInProgressIcon } from '@patternfly/react-icons';

const PublishingInProgressLabel = () => (
  <Tooltip content='Snapshot publishing is in progress. The distribution URL will be available shortly.'>
    <Label variant='outline' color='green' isCompact icon={<RhUiInProgressIcon />}>
      Publishing in progress
    </Label>
  </Tooltip>
);

export default PublishingInProgressLabel;
