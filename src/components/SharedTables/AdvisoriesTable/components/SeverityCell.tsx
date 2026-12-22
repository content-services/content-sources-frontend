import {
  RhUiSeverityCriticalFillIcon,
  RhUiSeverityImportantFillIcon,
  RhUiSeverityModerateFillIcon,
  RhUiSeverityMinorFillIcon,
  RhUiSeverityNoneFillIcon,
} from '@patternfly/react-icons';
import {
  t_global_color_severity_critical_100,
  t_global_color_severity_important_100,
  t_global_color_severity_moderate_100,
  t_global_color_severity_minor_100,
  t_global_color_severity_none_100,
} from '@patternfly/react-tokens';
import { useMemo } from 'react';
import { createUseStyles } from 'react-jss';
import { Flex, FlexItem } from '@patternfly/react-core';

const useStyles = (severity: string) => {
  let color: string = t_global_color_severity_none_100.value;
  switch (severity) {
    case 'minor':
    case 'low':
      color = t_global_color_severity_minor_100.value;
      break;
    case 'moderate':
      color = t_global_color_severity_moderate_100.value;
      break;
    case 'important':
      color = t_global_color_severity_important_100.value;
      break;
    case 'critical':
      color = t_global_color_severity_critical_100.value;
      break;
  }

  return createUseStyles({ icon: { fill: color } });
};

interface Props {
  severity: string;
}

export default function SeverityCell({ severity }: Props) {
  const loweredSeverity = severity?.toLowerCase();
  const classes = useStyles(loweredSeverity)();

  const Icon = useMemo(() => {
    switch (loweredSeverity) {
      case 'minor':
      case 'low':
        return RhUiSeverityMinorFillIcon;
      case 'moderate':
        return RhUiSeverityModerateFillIcon;
      case 'important':
        return RhUiSeverityImportantFillIcon;
      case 'critical':
        return RhUiSeverityCriticalFillIcon;
      default:
        return RhUiSeverityNoneFillIcon;
    }
  }, [loweredSeverity]);

  return (
    <Flex gap={{ default: 'gapSm' }}>
      <FlexItem>
        <Icon className={classes.icon} />
      </FlexItem>
      <FlexItem>{severity}</FlexItem>
    </Flex>
  );
}
