/**
* 支架成本中心、预算号逻辑
* 描述: 1、不区分业务类型, 判断COPQ为是:成本中心-》S0928;预算号-》 国内支架: 账套_COPQ_项目号_F
                                                               国际支架：
                                                                拖车段: 账套_COPQ_项目号_F
                                                                海运段/铁路段/空运段: 账套_COPQ_项目号_F_Sea
                                                                海外段: 账套_COPQ_项目号_F
        2、如果COPQ为否,则需要根据业务类型判断: 1)售后业务-->成本中心-S0917 ;预算号: 账套_GCS(TRACKER)_W  
                                             2)调拨业务/委外加工-->成本中心-M0913 ;预算号: 账套_TWGM_B999_OH
                                             3)杂项业务:业务填写是什么就是什么      
                                             4)销售业务,增补业务，备货业务、退货业务-》成本中心-S0928 
                                                                                    预算号-》  国内支架: 账套_项目号_F
                                                                                              国际支架：
                                                                                               拖车段: 账套_项目号_F
                                                                                               海运段/铁路段/空运段: 账套_项目号_F_Sea
                                                                                               海外段: 账套_项目号_F   
        3、如果都不满足,默认成本中心                                                                                                                                            
* @param $ rows:代表基础订单或者srm发货通知
* 参数配置: TBU成本中心基础数据:COST_CENTER_TO_CC_TYPE
           BUSINESS_TYPE_TO_ERP_TYPE
           默认成本中心: DEFAULT_COST_CENTER
* @auth hss 20250305
*/

common.create_cost_center_or_budget=function($, rows){
    //循环获取数据
    rows.forEach(function(row){
        var dtCenter
        //判断成本中心是否为空
        if(common.isNullOrEmpty(row.cost_center)){
            dtCenter= $.queryService.select("tms_base_model").isNull("is_active").eq("execute_bu",row.execute_bu)
                                              .eq("query_type", "DEFAULT_COST_CENTER").findAll();
           row.cost_center=dtCenter.size()>0?"S0928":dtCenter.get(0).des;//复制默认中心

        }else{
            //判断基础数据是否存在
            $.queryService.select("tms_base_model").isNull("is_active").eq("query_type", "COST_CENTER_TO_CC_TYPE").findAll();
        }
       
        //COPQ有默认值,不可能为空:1代表是;0代表否
        if(row.is_cq_pq == "1"){
         
        }
    })
}