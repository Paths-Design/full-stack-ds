// Generated from ComponentIR. Regenerate with pnpm run generate:unity.
using System;
using UnityEngine.UIElements;

namespace FullStackDS
{
    [UxmlElement]
    public partial class NavList : VisualElement
    {
        [UxmlAttribute] public string Orientation { get => Variants.Get(this, "nav-list", "vertical", "horizontal"); set { Variants.Set(this, "nav-list", value, "vertical", "horizontal"); } }
        public NavList()
        {
            name = "root";
            AddToClassList("nav-list");
            Gap.Attach(this);
            Theme.AddStyleSheet(this);
            Orientation = "vertical";
        }
    }

    [UxmlElement]
    public partial class NavListList : VisualElement
    {
        public NavListList()
        {
            name = "list";
            AddToClassList("nav-list__list");
            Gap.Attach(this);
        }
    }

    [UxmlElement]
    public partial class NavListItem : VisualElement
    {
        public NavListItem()
        {
            name = "item";
            AddToClassList("nav-list__item");
        }
    }
}
