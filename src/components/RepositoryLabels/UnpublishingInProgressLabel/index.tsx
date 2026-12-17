import { Label, Tooltip } from '@patternfly/react-core';
import { RhUiInProgressIcon } from '@patternfly/react-icons';

const UnpublishingInProgressLabel = () => (
  <Tooltip content='Snapshot unpublishing is in progress.'>
    <Label variant='outline' color='orange' isCompact icon={<RhUiInProgressIcon />}>
      Unpublishing in progress
    </Label>
  </Tooltip>
);

export default UnpublishingInProgressLabel;
