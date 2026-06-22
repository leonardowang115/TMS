/**
* 生成运输订单-公共方法
* 描述: 根据基础订单生成运输订单
* @param $
* @auth hss 20241209
*/
common.tbu_base_create_release = function ($, row, dataList, number){
    var oreMap = common.hashMap();
    var totleVolume=0,totleWeight=0;
    var weightPer=0,volumePer=0,lwhPer=0;
        oreMap.put("confirm_status","NEW");//确认状态默认新增
        oreMap.put("dispatch_status","OR_NOT_PLANNED");//调度状态默认未调度
        oreMap.put("order_type",row.order_type);//订单类型
        oreMap.put("business_type", row.business_type);//业务类型

        //目的地
        if(row.dest_location_id!=null && row.dest_location_id!=""){
            var dest = $.queryService.select("md_location").eq("id",row.dest_location_id).find();
            oreMap.put("dest_location_id",dest.id);//收货地址ID
            oreMap.put("dest_location_name",dest.name);//收货地址NAME
            oreMap.put("dest_location_description",dest.description);//收货点详细地址
        }
        oreMap.put("sub_pi",row.sub_pi);//sub-pi
        oreMap.put("project_code",row.project_code);//项目编码
        oreMap.put("project_name",row.project_name);//项目名称
        oreMap.put("inco_term",row.inco_term);//贸易条款
        oreMap.put("transport_mode",row.transport_mode);//运输方式
        oreMap.put("plan_arrange_date",row.plan_arrange_date);//放货日期（发运开始日期）
        oreMap.put("delivery_time",row.delivery_time);//货好日期（发运开始日期）
        oreMap.put("is_cq_pq",row.is_cq_pq);//是否COPQ
        oreMap.put("is_free",row.is_free);//是否免费
        oreMap.put("execute_bu","TBU");//默认bo
        oreMap.put("or_generate_source","ob");//运输订单生成来源
        oreMap.put("order_base_id", row.id);
        oreMap.put("order_base_no",row.order_base_no);
        oreMap.put("port_of_source_location_id",row.port_of_source_location_id);//起运港ID
        oreMap.put("port_of_source_location_name",row.port_of_source_location_name);//起运港NAME
        oreMap.put("port_of_dest_location_id",row.port_of_dest_location_id);//目地港ID
        oreMap.put("port_of_dest_location_name",row.port_of_dest_location_name);//目地港NAME
        oreMap.put("equipment_id",row.equipment_id);//车型、箱型
        oreMap.put("equipment",row.equipment_group);
        oreMap.put("bl_no",row.bl_no);//提单号
        oreMap.put("booking_no",row.booking_no);//订舱号
        oreMap.put("shipowner_id",row.shipowner_id);//船公司
        oreMap.put("shipowner",row.shipowner);
        oreMap.put("m_vsl_voy",row.m_vsl_voy);//船名船次
        oreMap.put("f_vsl_voy",row.f_vsl_voy);//驳船船名船次
        oreMap.put("destination_port_free_date",row.destination_port_free_date);//目的港免箱期
        oreMap.put("destination_port_free_date2",row.destination_port_free_date2);//目的港免堆期
        oreMap.put("early_pickup_date",row.early_pickup_date);//预计提货日期
        oreMap.put("route",row.route);//航线
        oreMap.put("require_etd",row.require_etd);//要求ETD
        oreMap.put("require_eta",row.require_eta);//要求ETA
        oreMap.put("f_etd",row.f_etd);//驳船ETD
        oreMap.put("f_eta",row.f_eta);//驳船ETA
        oreMap.put("sales_area",row.sales_area);//销售区域
        oreMap.put("shipper",row.shipper);//Shipper
        oreMap.put("consignee",row.consignee);//Consignee
        oreMap.put("notify_party",row.notify_party);//NotifyParty
        oreMap.put("file_require",row.file_require);//文件要求
        oreMap.put("m_etd",row.etd);//预计开船时间
        oreMap.put("m_eta",row.eta);//预计到港时间
        oreMap.put("pi_no",row.opi_number);//合同号
        oreMap.put("new_ac_set",row.new_ac_set);//账套
        oreMap.put("clearing_company",row.clearing_company);//结算公司
        oreMap.put("carrier_id",row.carrier_id);//承运商
        oreMap.put("carrier",row.carrier);
        oreMap.put("cost_center",row.cost_center);//成本中心
        oreMap.put("quarter",row.rr_quarter);
        oreMap.put("arrange_date",row.arrange_date);
        oreMap.put("budget_number",row.budget_number);
        oreMap.put("cost_center_attribute",row.cost_center_attribute);//成本中心属性
        oreMap.put("project_size",row.total_mw);//项目容量
        oreMap.put("total_mw",row.total_mw);//项目容量
        oreMap.put("first_eta",row.require_eta);//初次eta
        oreMap.put("first_etd",row.require_etd);//初次eta
        oreMap.put("free_days",row.free_days);
        oreMap.put("customer_name",row.customer);
        oreMap.put("customer_id",row.customer_id);
        logger.info("oreMap==="+row.project_size)
        var orCheckIsRateCount = $.queryService.select("tm_order_release").eq("is_rate_bs","1").eq("order_base_id",row.id).count();
        if(orCheckIsRateCount<=0){
           oreMap.put("is_rate_bs","1");//本次发放的运输订单中,随机取一条订单将is_rate_bs='1'，其他='0'即可；
        }else{
           oreMap.put("is_rate_bs","0");
        }
     //===写入运输订单表===
      $.queryService.insert("tm_order_release", oreMap);
      if(row.order_type.indexOf("国际")>=0){
          common.set_rate_bs($,row.order_base_no)
      }
     //写入明细表,根据车次查询托盘信息
     var length=0;var srmShipmentNo,srmBoxNo;
     var sourceLocationId,sourceLocationName,sourceDestination;
     dataList.forEach(function(aux){
        var lineMap =common.hashMap();//明细
        var orderRelLineNo = oreMap.order_no + '-' + common.PrefixInteger((length+1),5);
            lineMap.put("order_line_no",orderRelLineNo);//行号
            lineMap.put("order_release_id",oreMap.id);//运输订单关系
            lineMap.put("order_no",oreMap.order_no);//运输订单
            lineMap.put("order_base_id", row.id);
            lineMap.put("order_base_no",row.order_base_no);
            lineMap.put("pallet_number",aux.pallet_number);//托盘号
            lineMap.put("business_type",row.business_type);//业务类型(获取头表类型)
            lineMap.put("shipping_advice_id",aux.shipping_advice_id);//发货通知id
            lineMap.put("shipping_advice_no",aux.shipping_advice_no);//发货通知单号
            lineMap.put("shipping_advice_line_id",aux.shipping_advice_line_id);//发货通知行id
            lineMap.put("shipping_advice_line_no",aux.shipping_advice_line_no);//发货通通知行id
            lineMap.put("source_location_id",aux.source_location_id);//提货地id
            lineMap.put("source_location_name",aux.source_location_name);//提货地名称
            lineMap.put("source_destination",aux.source_destination);//提货地详细地址
            lineMap.put("dest_location_id",aux.dest_location_id);//收货地址
            lineMap.put("dest_location_name",aux.dest_location_name);
            lineMap.put("dest_location_description",aux.dest_location_detail);
            lineMap.put("pallets",1);//总托数1
            lineMap.put("volume",aux.volume_per_pallet==null?0:Number(aux.volume_per_pallet));//单个体积
            lineMap.put("volume_per_pallet",aux.volume_per_pallet==null?0:Number(aux.volume_per_pallet));//单托体积
            lineMap.put("weight",aux.total_weight==null?0:Number(aux.total_weight));//单个重量
            lineMap.put("weight_per_pallet",aux.total_weight==null?0:Number(aux.total_weight));//单托重量
            lineMap.put("length",aux.unit_length);//长
            lineMap.put("width",aux.unit_width);//宽
            lineMap.put("height",aux.unit_height);//高
            lineMap.put("execute_bu","TBU");//默认bo
            lineMap.put("batch_no",aux.batch_no);//批次号
            lineMap.put("site_no",aux.site_no);//地块
            lineMap.put("supplier",aux.supplier);//供应商
            lineMap.put("initial_supplier",aux.initial_supplier);//原始供应商
            lineMap.put("initial_supplier_id",aux.initial_supplier_id);//原始供应商ID
            lineMap.put("initial_supplier_code",aux.initial_supplier_code);//原始供应商代码
            lineMap.put("initial_address_id",aux.initial_address_id);//原始提货地址ID
            lineMap.put("initial_address_name",aux.initial_address_name);//原始提货地址NAME
            lineMap.put("package_type",aux.package_type);//包装类型
            lineMap.put("plastic_packaging_material",aux.plastic_packaging_material);//塑料包材含量
            lineMap.put("project_code",aux.project_code);//项目编码
            lineMap.put("project_name",aux.project_name);//项目名称
            lineMap.put("customer_id",aux.customer_id);//客户
            lineMap.put("customer_name",aux.customer_name);//客户名称
            lineMap.put("srm_shipment_no",aux.srm_shipment_no);//TMS车次号
            lineMap.put("srm_box_no",aux.srm_box_no);//虚拟箱号
            lineMap.put("equipment",aux.equipment);//箱型车型
            lineMap.put("equipment_id",aux.equipment_id);
            lineMap.put("sales_route",aux.sales_route);//销售路径
            lineMap.put("new_ac_set",aux.new_ac_set);//账套
            lineMap.put("ac_set",aux.new_ac_set);//账套
            lineMap.put("packing_list_no",aux.packing_list_no);//装箱单号
            lineMap.put("qty",aux.qty);//数量
            lineMap.put("specification",aux.specification);//规格
            lineMap.put("cost_center",aux.cost_center);//成本中心
            lineMap.put("budget_number",aux.budget_number);//预算号
            lineMap.put("pi_no",aux.pi_no);//合同号
            lineMap.put("net_weight",aux.net_weight);//净重
            lineMap.put("gd_no",aux.gd_no);

          $.queryService.insert("tm_order_release_line", lineMap);

        totleWeight += Number(aux.total_weight);
        totleVolume += Number(aux.volume_per_pallet);
        length++;
        weightPer=Number(aux.total_weight),
        volumePer=Number(aux.volume_per_pallet),
        lwhPer=aux.unit_length+'*'+aux.unit_width+'*'+aux.unit_height;
        srmShipmentNo=aux.srm_shipment_no;
        srmBoxNo=aux.srm_box_no;
        //获取地址信息
        sourceLocationId=aux.source_location_id;
        sourceLocationName=aux.source_location_name;
        sourceDestination=aux.source_destination;
          //===查询托盘对应的料号====
          var itemList =$.queryService.select("tm_order_base_item").eq("order_base_line_id", aux.id).findAll();
          itemList.forEach(function(itm){
            var map =common.hashMap();
              itm.put("order_release_line_id",lineMap.id);//order_release_line的id
              itm.put("order_release_id",oreMap.id);//基础订单id
              itm.put("order_release_no",oreMap.order_no);//基础订单号
              map.putAll(itm)
              map.put("id",null)
              $.queryService.insert("tm_order_release_item", map);
          });
     });
      //更新订单表的总体积等
     var upMap = common.hashMap();
     //生成SRM粘贴虚拟箱号
      //提货地
     upMap.put("source_location_id",sourceLocationId);//提货地址ID
     upMap.put("source_location_name",sourceLocationName);//提货地址NAME
     upMap.put("source_location_description",sourceDestination);//提货点详细地址
     //查询供对应地址的供应商
    var lcoationL =$.queryService.select("md_transportation_query").eq("id", sourceLocationId).findAll("cyz__id","cyz__name","cyz__full_name");
    //取提货地址上对应的供应商
    logger.info("=dddd=="+weightPer+"=cccc="+volumePer+"==bbbb="+totleWeight+"=aaa==="+totleVolume)
     upMap.put("supplier_id",lcoationL.size()==0?"":lcoationL.get(0).cyz__id);
     upMap.put("supplier_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__name);//产品供应商
     upMap.put("supplier_full_name",lcoationL.size()==0?"":lcoationL.get(0).cyz__full_name);//产品供应商全称
     upMap.put("srm_shipment_no",srmShipmentNo);//srm车次号
     upMap.put("srm_box_no",srmBoxNo);//虚拟箱号
     upMap.put("weight_per_pallets",weightPer);//单托重量
     upMap.put("volume_per_pallets",volumePer);//单托体积
     upMap.put("lwh_per_pallets",lwhPer);//单托长宽高
     upMap.put("pallets",length);//托数
     upMap.put("weight",totleWeight);//总重量
     upMap.put("volume",totleVolume);//总体积
    //更新订单
    $.queryService.createUpdate("tm_order_release").set(upMap).eq("id", oreMap.id).update()
}

/**
* 基础订单：发放生成运输订单
* 描述: 勾选一个或者多个基础订单生成运输订单(TODO: 先按照一对一的模式生成运输订单)
* @param $
* @auth hss 20250122
*/
actions.tbu_order_base_grant = function($, namespace, request, response) {
    logger.info("===================开始执行》基础订单发放生成运输订单========================");
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
     var allCtMap = common.hashMap();//成本中心map
     var bmMap = common.hashMap();//成本中心map
     var dtMap = common.hashMap();//默认成本中心
     var groupMap =common.hashMap();
     var list = common.arrayList();
     var ob_id_list=common.arrayList()
    //===循环处理基础信息====
    rows.forEach(function(row){
         ob_id_list.add(row.id)
    });
    //根据基础订单查询明细托盘数据
    var dataList =$.queryService.select("tm_order_base_line").in("order_base_id", ob_id_list).eq("grant_status","未发放").findAll();
    list.addAll(dataList);
    //查询枚举进行赋值成本中心map
    var  checkList =$.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                            .eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
    checkList.forEach(function(ck){
        allCtMap.put(ck.sou1,ck.des)
    })
    //查询预算号信息
    var budgetNumber= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                            .eq("query_type", "BUSINESS_TYPE_TO_ERP_TYPE").findAll();
        budgetNumber.forEach(function(bm){
            if(bm.sou1!=null) {
                bmMap.put(bm.sou1+bm.sou3,bm.des);
            }else{
                bmMap.put(bm.sou3,bm.des);
            }
        })
    //查询默认成本中心
    var dtCenter= $.queryService.select("md_base_data").isNull("is_active").eq("execute_bu","TBU")
                                                     .eq("query_type", "DEFAULT_COST_CENTER").findAll();
        dtCenter.forEach(function(dt){
            dtMap.put(dt.sou1,dt.des);
        })
    //获取所有明细进行分组，根据车次信息
    list.forEach(function(aux){
        var boxCode = aux.srm_box_no;
        var detailMap = common.hashMap();
            detailMap.put("box_code",aux.srm_box_no);
            detailMap.putAll(aux);
        if (!groupMap[boxCode]) {
            groupMap[boxCode] = [];
        }
        groupMap[boxCode].push(detailMap);
    });
     //基础订单明细，根据车次信息分组之后,生成多个运输订单
     var number=0;
     for (var key in groupMap) {
        var first = groupMap[key][0];//获取第一条数据
        var lineList = groupMap[key];
        number++;
        var orbList =$.queryService.select("tm_order_base").eq("id", first.order_base_id).find();
        //效验订舱委托且是否订舱委托完成
        common.tmObSeaCheckToReleaseTbu($, orbList);

        //调用生成成本中心和预算号
        common.create_cost_center_or_budget($, orbList, lineList, checkList, allCtMap, bmMap, dtMap)

        //调用生成运输订单公共方法
        common.tbu_base_create_release($, orbList,  lineList, number);

        //更新基础订单表发放状态
         $.queryService.createUpdate("tm_order_base").set("status", "released").eq("id", first.order_base_id).update();
         //批量更新订单明细
         $.queryService.createUpdate("tm_order_base_line").eq("order_base_id", first.order_base_id).set("released_qty",1).set("grant_status","已发放").update()

    }
    //返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


 /**
* 查看物料明细
* 描述: 点击托盘查看，查看托盘对应的物料明细数据
* @param $
* @auth hss 20250220
*/
actions.order_base_item_pallet = function($, namespace, request, response) {
    logger.info("===================开始执行》查看物料明细数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
    var list = common.arrayList(); //list存放dataset数据集
    //查询托盘明细
    var data =$.queryService.select("tm_order_base_item").eq("order_base_line_id", ids).findAll();
    logger.info(data.size())
    list.addAll(data)
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "packingDetail",
		value: {
			"rows": list
		}
	};
 }



//TBU国际基础订单发放校验公共方法
common.tmObSeaCheckToReleaseTbu = function($,tmOrderBaseDataBase){
    //1、基础订单校验
    //1.2、校验是否需要订舱委托且是否订舱委托完成
    if (common.isNullOrEmptyNew(tmOrderBaseDataBase.transport_mode)) {
      //基础订单[{0}]未填写运输方式
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoTransportMode", args, "默认内容");
    }
    if (tmOrderBaseDataBase.booking_status == 'unbooking' || tmOrderBaseDataBase.booking_status == 'booking_commission' || common.isNullOrEmptyNew(tmOrderBaseDataBase.booking_status)) {
      // 未订舱委托，则校验是否需要订舱委托--海运非F条款
      if (tmOrderBaseDataBase.inco_term != 'FOB' && tmOrderBaseDataBase.inco_term != 'FCA') {
        if (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3') {
          //基础订单[{0}]未完成订舱委托
          var args=[tmOrderBaseDataBase.order_base_no]
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingConfirm", args, "默认内容");
        }
      }
    }
    if(tmOrderBaseDataBase.booking_status!='booking_completed' && (tmOrderBaseDataBase.transport_mode == '2' || tmOrderBaseDataBase.transport_mode == '3')){
        throw tmOrderBaseDataBase.order_base_no+"未订舱确认,不能发放"
    }

    //1.3、托书号/订舱号、提单号不能同时为空
    if (common.isNullOrEmptyNew(tmOrderBaseDataBase.bl_no) && common.isNullOrEmptyNew(tmOrderBaseDataBase.booking_no)) {
      //基础订单[{0}]的托书号/订舱号和提单号不能全部为空
      var args=[tmOrderBaseDataBase.order_base_no]
      throw $.getProject().getMessageSourceAccessor().getMessage("response.tmObSeaCheckToRelease.checkOBNoBookingNoOrBlNo", args, "默认内容");
    }

  }
