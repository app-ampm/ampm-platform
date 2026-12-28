import { useState } from "react";

import { HOME_COUNTRY, type TypedPhone } from "@ampm/core";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { PhoneInput, type PhoneInputProps } from "./phone-input";

function Phone({
  initial = { country: HOME_COUNTRY, number: "" },
  ...props
}: Partial<PhoneInputProps> & { readonly initial?: TypedPhone }) {
  const [value, setValue] = useState<TypedPhone>(initial);
  return (
    <PhoneInput
      label="Mobile"
      placeholder="e.g. 98765 43210"
      {...props}
      value={value}
      onChange={setValue}
    />
  );
}

export const stories = defineStories({
  title: "PhoneInput",
  stories: [
    {
      name: "Empty, on India",
      description: "Press the code to choose another country.",
      render: () => <Phone helpText="We’ll send you a code." />,
    },
    {
      name: "A number from abroad",
      render: () => <Phone initial={{ country: "GB", number: "7911 123456" }} size="lg" />,
    },
    {
      name: "Error",
      render: () => (
        <Phone
          initial={{ country: HOME_COUNTRY, number: "98765" }}
          errorText="Enter a 10-digit mobile number"
        />
      ),
    },
    {
      name: "Disabled",
      render: () => <Phone initial={{ country: "AE", number: "50 123 4567" }} disabled />,
    },
    {
      name: "On paper",
      render: () => (
        <Card tone="paper">
          <Phone />
        </Card>
      ),
    },
  ],
});
