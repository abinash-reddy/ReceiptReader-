import React from "react";
import { AlertTriangle, CheckCircle2, Clock, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DeadlineStatus } from "@/lib/schemas";

export function StatusBadge({ status }: { status: DeadlineStatus }) {
  switch (status) {
    case "Active":
      return (
        <Badge variant="active">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Active
        </Badge>
      );
    case "Expiring Soon":
      return (
        <Badge variant="expiring">
          <Clock className="h-3.5 w-3.5" />
          Expiring Soon
        </Badge>
      );
    case "Expired":
      return (
        <Badge variant="expired">
          <AlertTriangle className="h-3.5 w-3.5" />
          Expired
        </Badge>
      );
    case "Information Missing":
    default:
      return (
        <Badge variant="missing">
          <HelpCircle className="h-3.5 w-3.5" />
          Information Missing
        </Badge>
      );
  }
}
